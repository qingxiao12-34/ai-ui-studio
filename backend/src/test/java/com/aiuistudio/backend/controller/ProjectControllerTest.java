package com.aiuistudio.backend.controller;

import com.aiuistudio.backend.dto.CreateProjectRequest;
import com.aiuistudio.backend.exception.GlobalExceptionHandler;
import com.aiuistudio.backend.model.Project;
import com.aiuistudio.backend.service.ProjectService;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

import java.time.Instant;
import java.util.NoSuchElementException;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(ProjectController.class)
@Import(GlobalExceptionHandler.class)
class ProjectControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @MockBean
    private ProjectService projectService;

    @Test
    void createProject_returns200_andApiResponse() throws Exception {
        Project p = new Project();
        p.setId("p1");
        p.setName("demo");
        p.setHtml("<h1>Hi</h1>");
        p.setPrompt("生成标题");
        p.setCreatedAt(Instant.now());
        p.setUpdatedAt(Instant.now());

        when(projectService.create(any())).thenReturn(p);

        mockMvc.perform(post("/api/projects")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(
                                new CreateProjectRequest("demo", "<h1>Hi</h1>", "生成标题")
                        )))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success").value(true))
                .andExpect(jsonPath("$.data.id").value("p1"))
                .andExpect(jsonPath("$.data.name").value("demo"));
    }

    @Test
    void getProject_notFound_returns404_json() throws Exception {
        when(projectService.get("not-exist"))
                .thenThrow(new NoSuchElementException("项目不存在: not-exist"));

        mockMvc.perform(get("/api/projects/not-exist"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.success").value(false))
                .andExpect(jsonPath("$.message").value("项目不存在: not-exist"));
    }
}